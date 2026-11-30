// An auto-player. It plays through the same commands as the player (act), so the tests, the balance table and
// the attract mode exercise the real rules. Pure, like the rest of js/sim.
//
// skill 1: an engaged player — taps enemies, catches every comet, casts on cooldown, shops every few seconds.
// skill 0.5: a casual player — shops twice a minute, catches half the comets, no tapping.
// skill 0: idle — shops once every few minutes, nothing else.

import { UPGRADES, DRONES, RESEARCH, LEGACY, DEF_TREE } from './data/upgrades.js';
import { ABILITIES, SKILLS } from './data/skills.js';
import { BOSS_BY_ID } from './data/planets.js';
import { S, planetOf } from './stats.js';
import { upCost, droneBuyCost, droneLvlCost, legacyCost, droneCount, deployedCount, defPoints, researchCost, activeResearch, droneUnlocked, skillOpen, worthCasting } from './game.js';

// skill targets in order: the bot raises the first one that is below its rank and affordable
const PLAN = [
    ['k_dmg', 4], ['b_hp', 2], ['k_rate', 2], ['k_dmg', 6], ['e_arc', 2], ['b_hp', 4], ['k_crit', 2], ['s_cloud', 2],
    ['k_dmg', 9], ['k_rate', 4], ['k_multi', 1], ['e_arc', 4], ['b_regen', 2], ['m_dmg', 3], ['s_harvest', 3],
    ['a_overdrive', 1], ['k_dmg', 12], ['e_chain', 2], ['e_tesla', 2], ['b_plate', 3], ['k_crit', 5], ['k_critmul', 3],
    ['k_multi', 2], ['s_corrode', 3], ['m_hp', 3], ['b_shield', 2], ['k_dmg', 15], ['e_tesla', 4], ['e_capacitor', 3],
    ['a_emp', 1], ['k_rail', 2], ['k_barrage', 2], ['s_swarmdmg', 3], ['a_surge', 1], ['c_range', 3], ['c_well', 3],
    ['m_respawn', 3], ['m_xp', 3], ['m_slot', 1], ['e_ion', 2], ['s_replicate', 2], ['s_goo', 2], ['c_stasis', 3],
    ['c_repulse', 1], ['c_horizon', 2], ['b_thorns', 3], ['b_emergency', 1], ['m_swarm', 2], ['m_slot', 2],
    ['k_dmg', 20], ['b_hp', 20], ['k_rate', 15], ['m_dmg', 20],
];
const UP_W = { t_power: 1.6, t_dmg: 2.2, t_crit: 3, t_combo: 3, t_auto: 1.8, u_dmg: 1, u_hp: 1.2, u_regen: 2.2, u_rate: 1.1, u_crit: 1.4, u_range: 2, u_rig: 1.6, u_xp: 2.5 };
const LEGACY_PLAN = ['L_dmg', 'L_nanite', 'L_hp', 'L_autocast', 'L_slot', 'L_sp', 'L_dmg', 'L_drone', 'L_autobuy', 'L_xp', 'L_start', 'L_offline', 'L_labs', 'L_nanite', 'L_hp'];

export function makeBot({ skill = 1 } = {}) {
    return { skill, shopT: 0, tapT: 0, cometRoll: null };
}

/** The commands the bot sends after `dt` seconds of play. */
export function botCommands(G, bot, dt) {
    const out = [];
    const sk = bot.skill;
    // taps: an engaged player pokes at the nearest enemies
    // taps: an engaged player taps about three times a second, at the nearest creature or at the probe
    if (sk >= 0.8) {
        bot.tapT -= dt;
        while (bot.tapT <= 0) {
            bot.tapT += 0.33;
            let best = null, bd = 1e9;
            for (const e of G.enemies) { const d = e.x * e.x + e.y * e.y; if (d < bd) { bd = d; best = e; } }
            out.push(best ? { t: 'tap', x: best.x, y: best.y } : { t: 'tap', x: 0, y: -0.5 });
        }
    }
    if (G.comet) {
        if (bot.cometRoll === null) bot.cometRoll = (G.comet.x * 9301 + G.comet.y * 49297) % 1;
        if (Math.abs(bot.cometRoll) < sk && G.comet.t < 8) out.push({ t: 'tap', x: G.comet.x, y: G.comet.y });
    } else bot.cometRoll = null;
    if (sk >= 0.5) for (const a of ABILITIES) if (S(G).ab[a.id] && G.ab[a.id] <= 0 && worthCasting(G, a.id)) out.push({ t: 'cast', id: a.id });

    bot.shopT -= dt;
    if (bot.shopT > 0) return out;
    bot.shopT = sk >= 0.8 ? 3 : sk >= 0.5 ? 30 : 180;
    shop(G, out);
    return out;
}

/** Spend what there is, the way a sensible player would. Pushes commands; never acts itself. */
export function shop(G, out) {
    const s = S(G);
    if (G.taken) { out.push({ t: 'launch' }); return; }
    // skill points
    let sp = G.sp, saving = false;
    const ranks = { ...G.skills };
    for (const [id, to] of PLAN) {
        const k = SKILLS.find((x) => x.id === id);
        if (k.req && !(ranks[k.req] | 0)) continue;
        while ((ranks[id] | 0) < Math.min(to, k.max) && sp >= k.cost) { out.push({ t: 'skill', id }); ranks[id] = (ranks[id] | 0) + 1; sp -= k.cost; }
        if ((ranks[id] | 0) < Math.min(to, k.max)) { saving = true; break; }        // save up for it
    }
    // the plan is done: any open node
    if (!saving) for (const k of SKILLS) while (sp >= k.cost && (ranks[k.id] | 0) < k.max && (!k.req || (ranks[k.req] | 0) > 0)) { out.push({ t: 'skill', id: k.id }); ranks[k.id] = (ranks[k.id] | 0) + 1; sp -= k.cost; }
    // legacy
    let cores = G.cores;
    for (const id of LEGACY_PLAN) {
        const L = LEGACY.find((x) => x.id === id);
        if ((G.legacy[id] | 0) >= L.max) continue;
        const c = legacyCost(G, id);
        if (c <= cores) { out.push({ t: 'legacy', id }); cores -= c; }
    }
    // research
    if (activeResearch(G) < s.labs) {
        let best = null, bc = Infinity;
        for (const R of RESEARCH) { const r = G.research[R.id] || { lvl: 0 }; if (r.t > 0 || r.lvl >= R.max) continue; const c = researchCost(r.lvl) * (R.id === 'r_boss' || R.id === 'r_drill' ? 0.7 : 1); if (c < bc) { bc = c; best = R.id; } }
        if (best && G.data >= researchCost(G.research[best]?.lvl | 0)) out.push({ t: 'research', id: best });
    }
    // defenders: deploy the strongest, spend their points
    const owned = Object.keys(G.defenders);
    if (owned.length) {
        const rank = (id) => BOSS_BY_ID[id].planet * 10 + G.defenders[id].lvl + (BOSS_BY_ID[id].warden ? 5 : 0) + (BOSS_BY_ID[id].role === 'tank' ? 3 : 0);
        const best = owned.slice().sort((a, b) => rank(b) - rank(a)).slice(0, s.slots);
        for (const id of owned) {
            const want = best.includes(id);
            if (G.defenders[id].deployed !== want && (!want || deployedCount(G) < s.slots || true)) {
                if (!want) out.push({ t: 'deploy', id, on: false });
            }
        }
        for (const id of best) if (!G.defenders[id].deployed) out.push({ t: 'deploy', id, on: true });
        for (const id of owned) {
            const d = G.defenders[id];
            let pts = defPoints(d);
            const tr = { ...d.tree };
            const order = ['ascend', 'sig', 'might', 'guard', 'haste'];
            while (pts > 0) {
                const node = order.map((n) => DEF_TREE.find((x) => x.id === n)).filter((n) => (tr[n.id] | 0) < n.max && (!n.need || d.lvl >= n.need))
                    .sort((a, b) => (tr[a.id] | 0) - (tr[b.id] | 0))[0];
                if (!node) break;
                out.push({ t: 'deftree', id, node: node.id }); tr[node.id] = (tr[node.id] | 0) + 1; pts--;
            }
        }
    }
    // nanites: drones first when cheap, then the best-value core upgrade, repeatedly
    let n = G.nanites;
    for (const D of DRONES) {
        if (!droneUnlocked(G, D.id)) continue;
        if (droneCount(G) < s.droneCap && droneBuyCost(G, D.id) < n * 0.4) { out.push({ t: 'drone', id: D.id }); n -= droneBuyCost(G, D.id); }
    }
    const lv = { ...G.up };
    const dl = Object.fromEntries(Object.entries(G.drones).map(([k, v]) => [k, v.lvl]));
    for (let i = 0; i < 200; i++) {
        let best = null, bc = Infinity, kind = 'up';
        for (const U of UPGRADES) {
            if ((lv[U.id] | 0) >= U.max) continue;
            const c = U.base * Math.pow(U.growth, lv[U.id] | 0);
            if (c * UP_W[U.id] < bc) { bc = c * UP_W[U.id]; best = U.id; kind = 'up'; }
        }
        for (const D of DRONES) {
            if (!G.drones[D.id]?.n) continue;
            const c = D.lvl * Math.pow(D.lvlGrowth, dl[D.id] | 0);
            if (c * 2.5 < bc) { bc = c * 2.5; best = D.id; kind = 'drone'; }
        }
        if (!best) break;
        const price = kind === 'up' ? UPGRADES.find((u) => u.id === best).base * Math.pow(UPGRADES.find((u) => u.id === best).growth, lv[best] | 0)
            : DRONES.find((d) => d.id === best).lvl * Math.pow(DRONES.find((d) => d.id === best).lvlGrowth, dl[best] | 0);
        if (price > n) break;
        n -= price;
        if (kind === 'up') { out.push({ t: 'buy', id: best }); lv[best] = (lv[best] | 0) + 1; }
        else { out.push({ t: 'droneLvl', id: best }); dl[best] = (dl[best] | 0) + 1; }
    }
    void planetOf; void upCost; void droneLvlCost;
}

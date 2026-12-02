// The curse: Corwen's level only falls, and each Ebb takes one thing he holds. Pure.

import { SKILLS, RELICS, MEMORIES } from './data/skills.js';
import { EBB_THRESHOLDS } from './data/world.js';
import { CAMP } from './data/world.js';
import { corwenStats, COMPANIONS } from './data/party.js';

/** Can this thing be let go of right now? Relics only go to a keeper who walks with Corwen (or to nobody). */
export function canRelease(G, id) {
    if (!G.held.includes(id)) return false;
    if (SKILLS[id]) return true;
    const r = RELICS[id];
    if (!r) return false;
    return r.keeper === null || G.joined.includes(r.keeper);
}

export function releasable(G) { return G.held.filter((id) => canRelease(G, id)); }

/** Give up one thing: spells are forgotten, relics go to their keeper. Emits the memory. */
export function release(G, id, how = 'ebb') {
    const i = G.held.indexOf(id);
    if (i < 0) return false;
    G.held.splice(i, 1);
    G.released.push(id);
    const r = RELICS[id];
    let to = null;
    if (r && r.keeper && G.joined.includes(r.keeper)) {
        to = r.keeper;
        G.given[id] = G.ch;
        addBond(G, to, CAMP.relicGift);
    }
    G.events.push({ type: 'release', id, how, to, name: SKILLS[id]?.name || r?.name, memory: MEMORIES[id] });
    // Corwen's max MP may fall with what he lets go (the staff); keep current values in range
    clampCorwen(G);
    return true;
}

export function addBond(G, who, n) {
    if (!COMPANIONS[who]) return;
    G.bond[who] = (G.bond[who] || 0) + n;
    G.events.push({ type: 'bond', who, amount: n, total: G.bond[who] });
}

/** The next Ebb threshold not yet paid, or null. */
export function nextEbb(G) {
    const t = EBB_THRESHOLDS[G.ebbs];
    return t !== undefined && G.level <= t ? t : null;
}

/** Lower Corwen's level (never raise it). Health and MP scale down with the new maximums. */
export function setLevel(G, level) {
    level = Math.max(0, Math.round(level));
    if (level >= G.level) return;
    const before = corwenStats(G.level), after = corwenStats(level);
    const p = G.party.corwen;
    if (p.hp > 0) p.hp = Math.max(1, Math.round(p.hp * after.maxHp / before.maxHp));
    p.mp = Math.round(p.mp * after.maxMp / before.maxMp);
    G.events.push({ type: 'drain', from: G.level, to: level });
    G.level = level;
}

export function clampCorwen(G) {
    const s = corwenStats(G.level);
    const p = G.party.corwen;
    p.hp = Math.min(p.hp, s.maxHp);
    p.mp = Math.min(p.mp, s.maxMp);
}

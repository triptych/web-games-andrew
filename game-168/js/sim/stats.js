// Broadside Bay — a crew member's effective numbers: type, level, perks and the voyage's trinkets. Pure.

import { LEVEL } from '../config.js';
import { CREW } from './data/crew.js';

const has = (G, t) => G.trinkets.includes(t);

/** Everything the battle needs about one crew member, computed fresh (cheap, and never stale after a perk). */
export function crewStats(G, c) {
    const T = CREW[c.type];
    const p = (id) => c.perks[id] || 0;
    const lv = c.lv - 1;
    let hp = T.hp * (1 + LEVEL.hp * lv) * (1 + 0.6 * p('tough'));
    if (T.kind === 'ship' && has(G, 'figurehead')) hp *= 1.3;
    let rate = T.rate * (1 + 0.2 * p('quick')) * (has(G, 'grog') ? 1.15 : 1);
    let range = (T.range + 0.6 * p('glass')) * (has(G, 'parrot') ? 1.1 : 1);
    let splash = T.splash || 0;
    if (p('grape')) splash = (splash || 0.4) + 0.6 * p('grape');
    let blastMul = 1;
    if (splash && has(G, 'powder')) { splash += 0.3; blastMul = 1.25; }
    return {
        kind: T.kind,
        hp: Math.round(hp),
        dmg: T.dmg * (1 + LEVEL.dmg * lv) * (1 + 0.3 * p('heavy')) * blastMul,
        rate,
        range,
        minRange: T.minRange || 0,
        splash,
        targets: (T.targets || 1) + p('double'),
        crit: (T.crit || 0) + 0.2 * p('lucky'),
        slow: Math.max(T.slow || 0, p('chain') ? 0.35 : 0),
        burn: p('redhot') ? 5 : 0,
        beast: T.beastBonus || 1,
        elite: p('deadeye') ? 1.6 : 1,
        plunder: 2 * p('plunder'),
        aura: T.aura || 0,
        move: T.move * (has(G, 'boots') ? 1.6 : 1),
        proj: T.proj,
    };
}

/** Experience still needed for the next level (Infinity at the cap). */
export const xpNeed = (c) => (c.lv >= LEVEL.max ? Infinity : LEVEL.need(c.lv));

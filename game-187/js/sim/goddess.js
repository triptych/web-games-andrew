// The goddess: faith, devotion, Divine Stature and her form. Pure.

import { NIGHT, BATTLE } from '../config.js';
import { LEVELS, FORMS, ARTIFACTS } from './data.js';

export function levelFor(devotion) {
    let lv = 1;
    for (let i = 1; i < LEVELS.length; i++) if (devotion >= LEVELS[i]) lv = i + 1;
    return lv;
}
export function formFor(level) {
    let f = FORMS[0];
    for (const x of FORMS) if (level >= x.from) f = x;
    return f;
}
/** Devotion needed for the next level, or null at the top. */
export function nextLevelAt(level) { return LEVELS[level] ?? null; }

export const auraRadius = (G) => NIGHT.aura + (G.level - 1) * 0.25;
export const has = (G, art) => G.artifacts.includes(art);
export const divineCost = (G) => BATTLE.divine - (has(G, 'heart') ? ARTIFACTS.heart.divineDiscount : 0);

/** Faith comes in: it also counts toward devotion, which raises the goddess's level. */
export function gainFaith(G, n, why = '') {
    if (n <= 0) return;
    G.faith += n;
    G.devotion += n;
    G.stats.faith += n;
    const lv = levelFor(G.devotion);
    while (G.level < lv) {
        const before = formFor(G.level).key;
        G.level++;
        G.events.push({ type: 'level', level: G.level });
        const after = formFor(G.level);
        if (after.key !== before) G.events.push({ type: 'form', key: after.key, name: after.name });
    }
    if (why) G.events.push({ type: 'faith', n, why });
}

export function spendFaith(G, n) {
    if (G.faith < n) return false;
    G.faith -= n;
    return true;
}

// Combos: poker hands read from the face values of every die in the tray. Pure.

import { COMBOS, ALL_SAME } from './data.js';

/**
 * The best combo of a list of face values, and whether they are all alike.
 * Returns { id, name, mult, kind, run, allSame, allMult }. comboLvl scales the bonus part of the multiplier.
 */
export function evaluate(values, comboLvl = 0) {
    const n = values.length;
    const counts = new Map();
    for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
    const sorted = [...counts.values()].sort((a, b) => b - a);
    const kind = sorted[0] || 0;
    const pairs = sorted.filter((c) => c >= 2).length;
    // the longest run of consecutive distinct values
    const uniq = [...counts.keys()].sort((a, b) => a - b);
    let run = uniq.length ? 1 : 0, cur = 1;
    for (let i = 1; i < uniq.length; i++) {
        cur = uniq[i] === uniq[i - 1] + 1 ? cur + 1 : 1;
        run = Math.max(run, cur);
    }
    const cands = [{ id: 'none', name: '', mult: 1 }];
    const add = (id, mult = COMBOS[id].mult) => cands.push({ id, name: COMBOS[id].name, mult });
    if (kind >= 2) add('pair');
    if (pairs >= 2) add('twopair');
    if (kind >= 3) add('three');
    if (run >= 4) add('straight4');
    if (kind >= 3 && pairs >= 2) add('full');
    if (run >= 5) add('straight5');
    if (kind >= 4) add('four');
    if (run >= 6) add('straightN', COMBOS.straightN.mult * Math.pow(1.6, run - 6));
    if (kind >= 5) add('five');
    if (kind >= 6) add('many', COMBOS.many.mult * Math.pow(1.6, kind - 6));
    const best = cands.reduce((a, b) => (b.mult > a.mult ? b : a));
    const k = 1 + 0.15 * comboLvl;
    const mult = 1 + (best.mult - 1) * k;
    const allSame = n >= 3 && kind === n;
    const allMult = allSame ? ALL_SAME.per * n : 1;
    let name = best.name;
    if (best.id === 'many') name = `${kind} of a Kind`;
    if (best.id === 'straightN') name = `Dragon Spine of ${run}`;
    return { id: best.id, name, mult, base: best.mult, kind, run, allSame, allMult };
}
